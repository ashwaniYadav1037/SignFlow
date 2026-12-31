# SignFlow model and training

Run the commands below from the project root. The production build supports both root and subdirectory hosting.

## Using the camera

Demo mode uses a generated photograph with illustrative labels. The three sample scores are hard-coded. Hello and thanks are outside this model's vocabulary. Use Sign library for the actual list and animated examples from training landmarks. Face the camera with good lighting, both shoulders and hands visible. Perform one sign over about a second. Lower your hands out of view for half a second before the next sign. The mirror toggle affects display only.

Video stays in the browser. Stop camera to store the most recent 30 nonempty session transcripts in local storage. Delete entries in History. Clear removes text from the current transcript. Speech uses the browser's speech synthesis service, which may use remote voices.

## Model and evaluation

The camera uses Google's [Hand Landmarker](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) and [Pose Landmarker Lite](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task). Features use shoulder-normalized upper-body positions, wrist locations and wrist-relative hand geometry. The browser resamples a rolling 1.45-second window to 16 frames and runs the exported PyTorch GRU with 128 hidden units and temporal mean pooling. Predictions use softmax. Three consecutive matches meeting the threshold commit one word per gesture. Motion gating reduces accidental static predictions but can miss small movements.

Training used 743 original usable sequences from [Deuserr/WLASL100_augmented](https://huggingface.co/datasets/Deuserr/WLASL100_augmented), skipping augmented filenames and clips with fewer than three frames containing hands. The selected checkpoint scored 108/168 top-1 (64.3%) and 128/168 top-3 (76.2%) on the supplied validation split after excluding overlapping filenames. This split was used for model selection. No independent test or signer separation was verified. The automated test checks training sample compatibility only. Scores are uncalibrated and unfamiliar gestures can be classified incorrectly with high confidence. This prototype does not handle continuous signing, grammar or emergency interpretation.

For retraining, download final_dataset_train_skel.zip and final_dataset_val_skel.zip from the dataset above. On Python 3.12 install torch==2.6.0 (CPU), numpy==1.26.4 and opencv-python-headless==4.11.0.86. Run from this folder:

```sh
python train.py final_dataset_train_skel.zip final_dataset_val_skel.zip
```

This overwrites the public model, vocabulary and sample files. Training uses OpenCV linear temporal resampling and PyTorch with online time and scale augmentation. The output also includes /tmp/parity.json with one input and expected logits for comparison.

Reference: Li et al., Word-level Deep Sign Language Recognition from Video: A New Large-scale Dataset and Methods Comparison, WACV 2020. Review [WLASL terms](https://github.com/dxli94/WLASL) and dataset rights before redistribution or use beyond research. No source videos are bundled.
